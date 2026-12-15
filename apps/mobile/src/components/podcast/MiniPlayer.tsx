import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';
import { Icon, Text, ThemeProvider, useTheme } from '@/design';
import { FULL_BLEED } from '@/design/structure/column';
import { COLUMNS } from '@/design/structure/wide-rules';
import { PopyImage } from '@/design/brand/PopyImage';
import { useFontScale } from '@/design/Text';
import {
  MINI_BAR,
  MINI_BUTTON,
  MINI_PADDING_V,
  miniPlayerClock,
  miniPlayerRowHeight,
  miniPlayerShowsThumb,
  miniPlayerSpoken,
} from '@/lib/mini-player';
import { webOr } from '@/lib/on-web';
import { splitEpisodeTitle } from '@/lib/podcast-screen';
import { usePlayer } from '@/state/player';
import { PlayButton } from './PlayerControls';

const THUMB_WIDTH = 78;
const THUMB_HEIGHT = Math.round((THUMB_WIDTH * 9) / 16);

export type MiniPlayerViewProps = {
  title: string;
  /** La miniature 16:9, ou la pochette recadrée ; sans image, Popy. */
  imageUrl: string | null;
  position: number;
  duration: number;
  playing: boolean;
  waiting: boolean;
  onOpen: () => void;
  onToggle: () => void;
  onClose: () => void;
  /** Au bas de l'écran, sans barre d'onglets dessous : il prend la zone sûre. */
  safeBottom?: boolean;
};

/**
 * Le mini-lecteur (chantier 37, §5.3, « le plateau jaune », D38) : un bandeau
 * jaune, la progression en filet sur son bord haut, la vignette 16:9, le titre
 * sur une ligne et « 12:30 sur 39:48 », lecture ou pause, et la croix qui
 * arrête et ferme. Le toucher ailleurs rouvre le lecteur.
 *
 * Lu en trois éléments : l'épisode, son titre entier et sa position, qui ouvre
 * le lecteur ; le bouton ; la croix. Il apparaît sans animation (§5.5). Aux
 * tailles d'accessibilité, la vignette s'efface : le titre et le temps gardent
 * leur place (D47).
 *
 * Jaune dans les deux thèmes (chantier 55, D3) : tout s'y lit en clair.
 */
export function MiniPlayerView(props: MiniPlayerViewProps) {
  return (
    <ThemeProvider scheme="light">
      <MiniPlayerBar {...props} />
    </ThemeProvider>
  );
}

function MiniPlayerBar({
  title,
  imageUrl,
  position,
  duration,
  playing,
  waiting,
  onOpen,
  onToggle,
  onClose,
  safeBottom,
}: MiniPlayerViewProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const fontScale = useFontScale();
  const ratio = duration > 0 ? Math.min(Math.max(position / duration, 0), 1) : 0;
  return (
    <View
      {...FULL_BLEED}
      style={{
        backgroundColor: colors['bg-brand'],
        paddingBottom: safeBottom ? insets.bottom : 0,
      }}
    >
      <View style={{ height: MINI_BAR, backgroundColor: colors.ink }}>
        {ratio > 0 ? (
          <View
            style={{
              width: `${ratio * 100}%`,
              height: '100%',
              backgroundColor: colors['bg-app'],
              borderColor: colors.ink,
              borderTopWidth: 1.5,
              borderBottomWidth: 1.5,
              borderRightWidth: ratio < 1 ? 1.5 : 0,
            }}
          />
        ) : null}
      </View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: MINI_PADDING_V,
          paddingLeft: 14,
          paddingRight: 8,
          minHeight: miniPlayerRowHeight(fontScale) + MINI_PADDING_V * 2,
          // Dans un navigateur large, le bouton et la croix restent près du titre.
          ...webOr({ width: '100%', maxWidth: COLUMNS.list, alignSelf: 'center' } as const, {}),
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={miniPlayerSpoken(title, position, duration)}
          accessibilityHint="Ouvre le lecteur."
          onPress={onOpen}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
        >
          {miniPlayerShowsThumb(fontScale) ? (
            <View
              style={{
                width: THUMB_WIDTH,
                height: THUMB_HEIGHT,
                borderRadius: 10,
                borderWidth: 2,
                borderColor: colors.ink,
                overflow: 'hidden',
                backgroundColor: colors['accent-soft'],
              }}
            >
              {imageUrl ? (
                <Image
                  source={{ uri: imageUrl }}
                  style={{ flex: 1 }}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              ) : (
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <PopyImage mood="content" size={28} />
                </View>
              )}
            </View>
          ) : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="label-m" color="text-on-brand" numberOfLines={1}>
              {splitEpisodeTitle(title).title}
            </Text>
            <Text
              variant="caption"
              color="text-on-brand-muted"
              numberOfLines={1}
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {miniPlayerClock(position, duration)}
            </Text>
          </View>
        </Pressable>
        <PlayButton
          playing={playing}
          waiting={waiting}
          onPress={onToggle}
          size={MINI_BUTTON}
          shadow={2}
          iconSize={20}
          fill="bg-app"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fermer le lecteur"
          accessibilityHint="Arrête l’épisode."
          onPress={onClose}
          hitSlop={8}
          style={{ width: 36, height: MINI_BUTTON, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="x" size={20} />
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Le mini-lecteur branché sur le lecteur de l'app : rien sans épisode chargé,
 * ni sur l'écran de cet épisode (`hideFor`, D33). Posé au-dessus de la barre
 * d'onglets, dans le flux : il pousse l'écran (D15).
 */
export function MiniPlayer({ hideFor, safeBottom }: { hideFor?: string; safeBottom?: boolean }) {
  const { episode, playing, waiting, position, duration } = usePlayer(
    useShallow((s) => ({
      episode: s.episode,
      playing: s.playing,
      waiting: s.waiting,
      position: s.position,
      duration: s.duration,
    })),
  );
  if (!episode || episode.slug === hideFor) return null;
  return (
    <MiniPlayerView
      title={episode.title}
      imageUrl={episode.imageUrl ?? episode.coverUrl}
      position={position}
      duration={duration > 0 ? duration : (episode.durationSeconds ?? 0)}
      playing={playing}
      waiting={waiting}
      safeBottom={safeBottom}
      onOpen={() => router.push({ pathname: '/podcast/[slug]', params: { slug: episode.slug } })}
      onToggle={() => usePlayer.getState().toggle()}
      onClose={() => usePlayer.getState().close()}
    />
  );
}
