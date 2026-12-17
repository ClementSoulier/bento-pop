import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type { AudioMode } from 'expo-audio';
import { ON_WEB } from '@/lib/on-web';
import { createSoundDesk, type SoundUse } from '@/lib/sound-mode';
import { usePlayer } from '@/state/player';

/**
 * Ce que les podcasts (chantier 37) et les sons du quiz (chantier 58) partagent :
 * `expo-audio` quand la build l'a, et le réglage du son de l'app, prêté par
 * `sound-mode.ts`.
 */

type ExpoAudio = typeof import('expo-audio');

let audio: ExpoAudio | null | undefined;

/**
 * `expo-audio`, ou `null` : les builds d'avant lui (15 à 19) ont le même
 * runtime 2.0.0, et l'importer les ferait planter au lancement (D32).
 */
export function expoAudio(): ExpoAudio | null {
  if (audio === undefined) {
    // Dans un navigateur, il n'y a pas de module natif à chercher : le paquet
    // y joue avec l'élément audio de la page (chantier 51).
    const present = ON_WEB || requireOptionalNativeModule('ExpoAudio');
    audio = present
      ? // eslint-disable-next-line @typescript-eslint/no-require-imports
        (require('expo-audio') as ExpoAudio)
      : null;
  }
  return audio;
}

const MODES: Record<SoundUse, Partial<AudioMode>> = {
  podcast: {
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    allowsRecording: false,
    // Android : la musique d'une autre app s'arrête, au lieu de repartir
    // seule à chaque pause. iOS fait de même par `keepAudioSessionActive`.
    interruptionMode: Platform.OS === 'android' ? 'doNotMixPersistent' : 'doNotMix',
  },
  // D22 du 58 : muet en mode silencieux, la musique du membre continue.
  quiz: {
    playsInSilentMode: false,
    shouldPlayInBackground: false,
    allowsRecording: false,
    interruptionMode: 'mixWithOthers',
  },
};

/** Safari seul sait le régler, depuis la 16.4 : ailleurs, un site se mélange déjà. */
function applyOnWeb(use: SoundUse): void {
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = use === 'quiz' ? 'ambient' : 'auto';
}

/** Le réglage du son de l'app, à qui en a besoin (D23 du 58). */
export const soundDesk = createSoundDesk({
  podcast: () => {
    const { episode, playing } = usePlayer.getState();
    if (!episode) return 'none';
    return playing ? 'playing' : 'paused';
  },
  apply: async (use, { quiet }) => {
    if (ON_WEB) {
      applyOnWeb(use);
      return;
    }
    const api = expoAudio();
    if (!api) return;
    if (quiet && Platform.OS === 'ios') {
      // iOS coupe la musique d'une autre app dès qu'une session ouverte cesse de se
      // mélanger. Fermée d'abord, elle ne se rouvre qu'à la lecture de l'épisode.
      await api.setIsAudioActiveAsync(false).catch(() => {});
    }
    await api.setAudioModeAsync(MODES[use]);
  },
});
