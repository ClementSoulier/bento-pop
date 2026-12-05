import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { CataloguePage, Specimen } from '@/components/dev/CataloguePage';
import {
  ChapterList,
  CurrentChapter,
  MiniPlayerView,
  PlayerControls,
  PodcastScene,
  Scrubber,
} from '@/components/podcast';
import { Button, Text, useTheme } from '@/design';
import {
  SKIP_BACK_SECONDS,
  SKIP_FORWARD_SECONDS,
  formatClock,
  formatSpeed,
  nextSpeed,
  remainingSeconds,
  resumePosition,
  skipTarget,
  type PlayableEpisode,
} from '@/lib/player-rules';
import {
  chapterLine,
  chapterTicks,
  currentChapterIndex,
  remainingClock,
  sortedChapters,
} from '@/lib/podcast-screen';
import { canPlayPodcasts, setPlayerVolume } from '@/lib/player-runtime';
import { usePlayer } from '@/state/player';

const SITE = 'https://supabase.bento-pop.com';
const STORAGE = `${SITE}/storage/v1/object/public`;

/** Deux vrais épisodes du site, lus là où le site les sert. */
const EPISODES: PlayableEpisode[] = [
  {
    id: '093d1e44-040c-47fc-b73b-af140af0b588',
    slug: 'catalogue-manga',
    title: 'Le manga à travers les âges',
    audioUrl: `${STORAGE}/episode-audio/093d1e44-040c-47fc-b73b-af140af0b588/podcast-manga-a-travers-les-ages-c198b9df.mp3`,
    coverUrl: `${STORAGE}/episode-media/podcast-audio/093d1e44-040c-47fc-b73b-af140af0b588/podcast-manga-a-travers-les-ages-09a5b842.jpg`,
    durationSeconds: 2388,
  },
  {
    id: '5b76448c-d449-42f0-a12b-18cf8326d972',
    slug: 'catalogue-youtube',
    title: 'Peut-on encore rire de tout sur YouTube ?',
    audioUrl: `${STORAGE}/episode-audio/5b76448c-d449-42f0-a12b-18cf8326d972/podcast-crazy-bomb-world-4495e9d7.mp3`,
    coverUrl: `${STORAGE}/episode-media/podcast-audio/5b76448c-d449-42f0-a12b-18cf8326d972/podcast-crazy-bomb-world-e4ca977f.jpg`,
    durationSeconds: 1256,
  },
];

/** Des chapitres de 39:48, ceux de l'épisode du manga, en partie. */
const CHAPTERS = sortedChapters(
  [
    { label: 'Introduction', startSeconds: 0 },
    { label: 'Hokusai et les estampes', startSeconds: 95 },
    { label: 'Kabuki, cinéma, bombe atomique : les inspirations', startSeconds: 322 },
    { label: 'Shigeru Mizuki, le mangaka qui a perdu un bras', startSeconds: 537 },
    { label: 'Akira Toriyama, le révolutionnaire du shōnen', startSeconds: 728 },
    { label: 'Gosho Aoyama et Détective Conan', startSeconds: 788 },
    { label: 'Disney, Lovecraft, Kingdom : les inspirations étrangères', startSeconds: 858 },
  ],
  2388,
);

/** Un fichier qui n'existe pas, pour l'erreur de chargement. */
const MISSING: PlayableEpisode = {
  ...EPISODES[0]!,
  id: 'catalogue-absent',
  title: 'Un fichier absent',
  audioUrl: `${STORAGE}/episode-audio/absent.mp3`,
};

/**
 * Le catalogue, lecteur (chantier 37) : les pièces de l'écran d'un podcast
 * (lot 3) et le mini-lecteur (lot 4), puis le banc audio du lot 1, le moteur
 * sur deux vrais épisodes. Le son y est coupé tant qu'on ne le demande pas :
 * la recette joue vingt minutes d'affilée.
 * `?base=http://127.0.0.1:8137` lit les fichiers par un relais local, qui sait
 * couper le réseau.
 */
export default function Lecteur() {
  const state = usePlayer();
  const { base } = useLocalSearchParams<{ base?: string }>();
  const [sound, setSound] = useState(false);
  useEffect(() => {
    setPlayerVolume(sound ? 1 : 0);
    return () => setPlayerVolume(1);
  }, [sound]);

  const left = remainingSeconds(state.position, state.duration);
  return (
    <CataloguePage title="Lecteur">
      <ScreenParts />
      <Specimen name="Épisodes">
        <Text variant="footnote" color="text-secondary">
          {canPlayPodcasts() ? 'Module natif présent.' : 'Module natif absent (D32).'}
        </Text>
        {[...EPISODES, MISSING].map((episode) => (
          <Button
            key={episode.id}
            block
            variant="secondary"
            label={`${episode.title} (${formatClock(resumePosition(state.progress[episode.id]))})`}
            onPress={() =>
              state.start({ ...episode, audioUrl: episode.audioUrl.replace(SITE, base ?? SITE) })
            }
          />
        ))}
      </Specimen>
      <Specimen name="État">
        <Text variant="subhead-strong">{state.episode?.title ?? 'Rien de chargé'}</Text>
        <Text variant="subhead" style={{ fontVariant: ['tabular-nums'] }}>
          {`${formatClock(state.position)} sur ${formatClock(state.duration)}, reste ${
            left === null ? '?' : formatClock(left)
          }`}
        </Text>
        <Text variant="subhead">
          {`${state.playing ? 'En lecture' : 'En pause'}${state.waiting ? ', en attente' : ''}, ${formatSpeed(state.speed)}`}
        </Text>
      </Specimen>
      <Specimen name="Commandes">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Button
            size="md"
            label={state.playing ? 'Mettre en pause' : 'Lire'}
            onPress={state.toggle}
          />
          <Button
            size="md"
            variant="secondary"
            label={`Reculer ${SKIP_BACK_SECONDS}`}
            onPress={() => state.skip(-SKIP_BACK_SECONDS)}
          />
          <Button
            size="md"
            variant="secondary"
            label={`Avancer ${SKIP_FORWARD_SECONDS}`}
            onPress={() => state.skip(SKIP_FORWARD_SECONDS)}
          />
          <Button
            size="md"
            variant="secondary"
            label={`Vitesse ${formatSpeed(state.speed)}`}
            onPress={state.cycleSpeed}
          />
          <Button
            size="md"
            variant="secondary"
            label="Dix secondes avant la fin"
            onPress={() => state.seekTo(state.duration - 10)}
          />
          <Button size="md" variant="danger" label="Fermer" onPress={state.close} />
          <Button
            size="md"
            variant="tertiary"
            label={sound ? 'Couper le son' : 'Mettre le son'}
            onPress={() => setSound(!sound)}
          />
        </View>
      </Specimen>
    </CataloguePage>
  );
}

/**
 * Les pièces de l'écran d'un podcast (chantier 37, lot 3), sans le lecteur :
 * une position, une vitesse et un état tenus par la page.
 */
function ScreenParts() {
  const { colors } = useTheme();
  const [position, setPosition] = useState(750);
  const [scrub, setScrub] = useState<number | null>(null);
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const shown = scrub ?? position;
  const current = currentChapterIndex(CHAPTERS, shown);
  return (
    <>
      <Specimen name="Plateau, sans image">
        <View style={{ backgroundColor: colors['bg-brand'], paddingTop: 60, paddingBottom: 36 }}>
          <PodcastScene imageUrl={null} badge="S2 · E6" imageHeight={150} />
        </View>
      </Specimen>
      <Specimen name="Jauge et chapitre en cours">
        <Scrubber
          position={shown}
          duration={2388}
          ticks={chapterTicks(CHAPTERS, 2388)}
          onScrub={setScrub}
          onSeek={setPosition}
          onSkip={(seconds) => setPosition(skipTarget(position, seconds, 2388))}
        />
        <Text variant="label-s" color="text-secondary" style={{ fontVariant: ['tabular-nums'] }}>
          {`${formatClock(shown)}   ${remainingClock(shown, 2388)}`}
        </Text>
        <CurrentChapter line={chapterLine(CHAPTERS, current)} onPress={() => {}} />
      </Specimen>
      <Specimen name="Commandes">
        <PlayerControls
          playing={playing}
          waiting={false}
          speed={speed}
          onToggle={() => setPlaying(!playing)}
          onSkip={(seconds) => setPosition(skipTarget(position, seconds, 2388))}
          onSpeed={() => setSpeed(nextSpeed(speed))}
          onShare={() => {}}
        />
        <PlayerControls
          playing
          waiting
          speed={1.25}
          onToggle={() => {}}
          onSkip={() => {}}
          onSpeed={() => {}}
          onShare={() => {}}
        />
      </Specimen>
      <Specimen name="Mini-lecteur">
        <MiniPlayerView
          title="D'Hokusai à Dandadan : l'histoire du manga à travers les âges | Edouard Kamykowska"
          imageUrl={EPISODES[0]!.coverUrl}
          position={position}
          duration={2388}
          playing={playing}
          waiting={false}
          onOpen={() => {}}
          onToggle={() => setPlaying(!playing)}
          onClose={() => {}}
        />
        <MiniPlayerView
          title="Un épisode sans image, en attente"
          imageUrl={null}
          position={0}
          duration={1256}
          playing
          waiting
          onOpen={() => {}}
          onToggle={() => {}}
          onClose={() => {}}
        />
      </Specimen>
      <Specimen name="Chapitres">
        <ChapterList
          chapters={CHAPTERS}
          current={current}
          playing={playing}
          onSelect={(chapter) => setPosition(chapter.startSeconds)}
        />
      </Specimen>
    </>
  );
}
