import { useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, View, findNodeHandle } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToast } from '@/components/primitives';
import { Text, useTheme } from '@/design';
import { useScreenWidth } from '@/design/structure/column';
import { episodeBadgeLabel, episodeImageUrl, type FeedEpisode } from '@/lib/episodes';
import { selectionFeedback } from '@/lib/haptics';
import { formatClock, type PlayableEpisode } from '@/lib/player-rules';
import {
  PLATE_BORDER,
  PLATE_PADDING,
  SCENE_VERTICAL_ROOM,
  chapterLine,
  chapterTicks,
  currentChapterIndex,
  plateImageHeight,
  podcastPublicUrl,
  podcastShareContent,
  podcastSubline,
  podcastSublineSpoken,
  remainingClock,
  sortedChapters,
  splitEpisodeTitle,
} from '@/lib/podcast-screen';
import { LINK_COPIED, shareContent } from '@/lib/share';
import { usePlayer } from '@/state/player';
import { ChapterList, CurrentChapter } from './ChapterList';
import { EpisodeAbout } from './EpisodeAbout';
import { PlayerControls } from './PlayerControls';
import { PodcastScene } from './PodcastScene';
import { Scrubber } from './Scrubber';
import { usePodcastPlayback } from './usePodcastPlayback';

export type PodcastPlayerProps = {
  episode: FeedEpisode;
  playable: PlayableEpisode;
  /** La page tirée vers le bas depuis son haut, sur iOS. */
  onClose: () => void;
  /**
   * Le tiroir descend jusqu'au bas de l'écran : sa tête garde la zone sûre.
   * Faux quand le mini-lecteur d'un autre épisode est dessous (D33).
   */
  reachesBottom?: boolean;
};

/** Au-dessus du plateau, la place de Popy ; en dessous, celle de la pastille et de l'ombre. */
const SCENE_TOP = 52;
const SCENE_BOTTOM = SCENE_VERTICAL_ROOM - SCENE_TOP;
const DRAWER_RADIUS = 34;
const DRAWER_SIDE = 22;
/**
 * Ce qu'il faut tirer la page vers le bas, depuis son haut, pour la fermer
 * sur iOS. Le geste de la pile (D40) n'y suffit pas : quand il commence avec
 * le défilement, react-native-screens donne la main au défilement
 * (`RNSScreenStack.mm`), et il ne part que de la barre du chevron.
 */
const PULL_TO_CLOSE = 90;

/**
 * L'écran d'un podcast (chantier 37, §5.2), « le plateau jaune » (D38) : la
 * scène sur le fond de marque, puis le tiroir, qui défile. Sa tête, le titre,
 * la jauge, le chapitre en cours et les commandes, tient au bas du premier
 * écran : la scène prend la hauteur qui reste, et son image se réduit quand il
 * en reste peu (le SE, le texte agrandi). En défilant, les chapitres, la
 * description et la plateforme.
 *
 * Le fond à pois est celui de l'écran, fixe ; un pan crème prolonge le tiroir
 * sous son bas, que le rebond d'iOS découvrirait.
 */
export function PodcastPlayer({
  episode,
  playable,
  onClose,
  reachesBottom = true,
}: PodcastPlayerProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const width = useScreenWidth();
  const showToast = useToast((s) => s.show);
  const playback = usePodcastPlayback(playable);
  const [scrub, setScrub] = useState<number | null>(null);
  const shown = scrub ?? playback.position;

  const chapters = useMemo(
    () => sortedChapters(episode.chapters, playback.duration),
    [episode.chapters, playback.duration],
  );
  const ticks = useMemo(
    () => chapterTicks(episode.chapters, playback.duration),
    [episode.chapters, playback.duration],
  );
  const current = currentChapterIndex(chapters, shown);
  const lastScrubChapter = useRef(current);

  const [viewport, setViewport] = useState(0);
  const [head, setHead] = useState(0);
  const measured = viewport > 0 && head > 0;
  const imageHeight = plateImageHeight(width, viewport - head);
  const frame = (PLATE_PADDING + PLATE_BORDER) * 2;
  // En points entiers, comme l'image (`plateImageHeight`) : le bord du tiroir
  // tombe sur un pixel plein.
  const sceneHeight = Math.round(
    Math.max(viewport - head, imageHeight + frame + SCENE_VERTICAL_ROOM),
  );

  const scroll = useRef<ScrollView>(null);
  const chaptersTop = useRef(0);
  const chaptersHeader = useRef<View>(null);

  const { title } = splitEpisodeTitle(episode.title);

  const onScrub = (position: number | null) => {
    const starting = scrub === null;
    setScrub(position);
    if (position === null) return;
    // Un chapitre franchi sous le doigt : le retour le plus léger.
    const index = currentChapterIndex(chapters, position);
    if (index !== lastScrubChapter.current && !starting) selectionFeedback();
    lastScrubChapter.current = index;
  };

  const showChapters = () => {
    scroll.current?.scrollTo({ y: sceneHeight + head + chaptersTop.current, animated: true });
    const node = chaptersHeader.current ? findNodeHandle(chaptersHeader.current) : null;
    if (node) setTimeout(() => AccessibilityInfo.setAccessibilityFocus(node), 400);
  };

  return (
    <View style={{ flex: 1 }} onLayout={(event) => setViewport(event.nativeEvent.layout.height)}>
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        onScrollEndDrag={(event) => {
          if (Platform.OS === 'ios' && event.nativeEvent.contentOffset.y < -PULL_TO_CLOSE) {
            onClose();
          }
        }}
      >
        <View
          style={{
            height: sceneHeight,
            paddingTop: SCENE_TOP,
            paddingBottom: SCENE_BOTTOM,
            justifyContent: 'center',
          }}
        >
          {measured ? (
            <PodcastScene
              imageUrl={episodeImageUrl(episode)}
              badge={episodeBadgeLabel(episode)}
              imageHeight={imageHeight}
            />
          ) : null}
        </View>
        <View
          style={{
            backgroundColor: colors['bg-app'],
            borderTopWidth: 2.5,
            borderTopColor: colors.ink,
            borderTopLeftRadius: DRAWER_RADIUS,
            borderTopRightRadius: DRAWER_RADIUS,
          }}
        >
          {/* Le rebond d'iOS, en bas : le tiroir continue au lieu du jaune. */}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: '100%',
              height: 1000,
              backgroundColor: colors['bg-app'],
            }}
          />
          <View
            onLayout={(event) => setHead(event.nativeEvent.layout.height)}
            style={{
              paddingTop: 24,
              paddingHorizontal: DRAWER_SIDE,
              paddingBottom: (reachesBottom ? Math.max(insets.bottom, 12) : 12) + 12,
            }}
          >
            <Text variant="title-2" accessibilityRole="header">
              {title}
            </Text>
            <Text
              variant="subhead"
              color="text-secondary"
              accessibilityLabel={podcastSublineSpoken(episode)}
              style={{ marginTop: 4, marginBottom: 16 }}
            >
              {podcastSubline(episode)}
            </Text>
            <Scrubber
              position={shown}
              duration={playback.duration}
              ticks={ticks}
              onScrub={onScrub}
              onSeek={playback.seekTo}
              onSkip={playback.skip}
            />
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}
            >
              <Text
                variant="label-s"
                color="text-secondary"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {formatClock(shown)}
              </Text>
              <Text
                variant="label-s"
                color="text-secondary"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {remainingClock(shown, playback.duration)}
              </Text>
            </View>
            {chapters.length > 0 ? (
              <View style={{ marginTop: 14 }}>
                <CurrentChapter
                  line={
                    current >= 0 ? chapterLine(chapters, current) : `${chapters.length} chapitres`
                  }
                  onPress={showChapters}
                />
              </View>
            ) : null}
            <View style={{ marginTop: 18 }}>
              <PlayerControls
                playing={playback.playing}
                waiting={playback.waiting}
                speed={playback.speed}
                onToggle={playback.toggle}
                onSkip={playback.skip}
                onSpeed={() => {
                  selectionFeedback();
                  usePlayer.getState().cycleSpeed();
                }}
                onShare={() => {
                  const content = podcastShareContent(episode, Platform.OS);
                  void shareContent(content, podcastPublicUrl(episode.slug)).then((outcome) => {
                    if (outcome === 'copied') showToast(LINK_COPIED, { variant: 'neutral' });
                  });
                }}
              />
            </View>
          </View>
          <View
            style={{
              paddingHorizontal: DRAWER_SIDE,
              paddingBottom: insets.bottom + 32,
            }}
          >
            {chapters.length > 0 ? (
              <View onLayout={(event) => (chaptersTop.current = event.nativeEvent.layout.y)}>
                <ChapterList
                  ref={chaptersHeader}
                  chapters={chapters}
                  current={current}
                  playing={playback.playing}
                  onSelect={(chapter) => playback.seekTo(chapter.startSeconds)}
                />
              </View>
            ) : null}
            <EpisodeAbout episode={episode} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
