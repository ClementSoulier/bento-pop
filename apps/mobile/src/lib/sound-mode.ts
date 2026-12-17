/**
 * À qui est le réglage du son, chantier 58 (D22 et D23) : il est commun à toute
 * l'app, et les podcasts et le quiz n'en veulent pas le même. Les podcasts jouent
 * en mode silencieux et coupent la musique des autres apps ; le quiz se tait en
 * mode silencieux et la laisse jouer.
 *
 * Le quiz l'emprunte, et seulement quand aucun épisode ne joue ; les podcasts le
 * reprennent avant de jouer. Pur, testé sous `node:test` ; `audio-runtime.ts` le
 * branche sur `expo-audio`.
 */
export type SoundUse = 'podcast' | 'quiz';

export type SoundDeskDeps = {
  /**
   * Pose le réglage. `quiet` : l'épisode est en pause, la musique d'une autre app ne
   * doit pas s'arrêter pour lui.
   */
  apply: (use: SoundUse, options: { quiet: boolean }) => Promise<void>;
  /** Où en est le lecteur de podcasts : `playing` dès qu'on veut qu'il joue. */
  podcast: () => 'none' | 'paused' | 'playing';
};

export type SoundDesk = {
  /** Le réglage est posé, et personne n'en attend un autre : on peut jouer tout de suite. */
  ready: (use: SoundUse) => boolean;
  /** À qui il va, posé ou en route. */
  owner: () => SoundUse | null;
  /** Les podcasts le reprennent : un épisode va jouer, ou joue déjà. */
  take: () => Promise<void>;
  /** Le quiz veut sonner. Faux, et rien ne change, quand un épisode joue. */
  lend: () => Promise<boolean>;
  /** Le quiz se ferme, ou l'app s'en va : rendu aux podcasts s'ils ont un épisode ouvert. */
  giveBack: () => Promise<void>;
};

export function createSoundDesk({ apply, podcast }: SoundDeskDeps): SoundDesk {
  /** Le dernier demandé, et le dernier posé : ils diffèrent le temps de la pose. */
  let wanted: SoundUse | null = null;
  let set: SoundUse | null = null;
  // Un réglage à la fois, dans l'ordre des demandes.
  let queue: Promise<void> = Promise.resolve();

  const put = (use: SoundUse, quiet: boolean): Promise<void> => {
    wanted = use;
    queue = queue.then(async () => {
      // Dépassé par une autre demande, ou déjà fait.
      if (wanted !== use || set === use) return;
      set = null;
      try {
        await apply(use, { quiet });
        set = use;
      } catch (e) {
        // Le prochain qui veut sonner réessaiera.
        console.warn('[son] réglage', e);
      }
    });
    return queue;
  };

  const ready = (use: SoundUse) => wanted === use && set === use;

  return {
    ready,
    owner: () => wanted,
    take: () => put('podcast', false),
    lend: async () => {
      if (podcast() === 'playing') return false;
      if (!ready('quiz')) await put('quiz', false);
      // Un épisode a pu partir entre-temps : il a repris le réglage.
      return ready('quiz');
    },
    giveBack: async () => {
      if (wanted === 'quiz' && podcast() === 'paused') await put('podcast', true);
    },
  };
}
