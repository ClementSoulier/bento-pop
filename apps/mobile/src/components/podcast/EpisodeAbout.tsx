import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Button, Text } from '@/design';
import { episodeActionLabel, episodeOpenHint, type FeedEpisode } from '@/lib/episodes';
import { useDeepLine } from './useDeepLine';

export type EpisodeAboutProps = {
  episode: Pick<FeedEpisode, 'kind' | 'platform' | 'openUrl' | 'description'>;
};

const FOLDED_LINES = 4;

/**
 * Le pied de l'écran d'un podcast (chantier 37, §5.2) : la description de la
 * page du site (D29), repliée à quatre lignes avec « Lire la suite » quand elle
 * en a plus, puis « Écouter sur Spotify ↗ », ou la page du site pour un
 * épisode que sa plateforme n'a pas encore repris (§13.4).
 *
 * Le nombre de lignes se mesure sur une copie invisible du texte entier : iOS
 * ne dit que les lignes montrées d'un texte replié.
 */
export function EpisodeAbout({ episode }: EpisodeAboutProps) {
  const [lines, setLines] = useState(0);
  const [open, setOpen] = useState(false);
  const deepLine = useDeepLine('subhead');
  const description = episode.description?.trim() ?? '';
  const folds = lines > FOLDED_LINES;
  return (
    <View>
      {description ? (
        <>
          <Text
            variant="title-3"
            accessibilityRole="header"
            style={{ paddingTop: 14, paddingBottom: 6 }}
          >
            L’épisode
          </Text>
          <View>
            <Text
              variant="subhead"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              onTextLayout={(event) => setLines(event.nativeEvent.lines.length)}
              style={[{ position: 'absolute', left: 0, right: 0, opacity: 0 }, deepLine]}
            >
              {description}
            </Text>
            <Text
              variant="subhead"
              numberOfLines={open || !folds ? undefined : FOLDED_LINES}
              style={deepLine}
            >
              {description}
            </Text>
          </View>
          {folds ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                open ? 'Réduire la description' : 'Lire la suite de la description'
              }
              onPress={() => setOpen(!open)}
              hitSlop={{ top: 8, bottom: 8 }}
              style={{ alignSelf: 'flex-start', marginTop: 8 }}
            >
              <Text variant="label-m" style={{ textDecorationLine: 'underline' }}>
                {open ? 'Réduire' : 'Lire la suite'}
              </Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
      <View style={{ alignItems: 'center', marginTop: 20 }}>
        <Button
          variant="secondary"
          size="md"
          label={episodeActionLabel(episode)}
          iconRight="arrow-up-right"
          accessibilityHint={episodeOpenHint(episode.platform)}
          onPress={() => {
            Linking.openURL(episode.openUrl).catch(() => {});
          }}
        />
      </View>
    </View>
  );
}
