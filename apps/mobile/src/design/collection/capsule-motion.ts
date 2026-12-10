import type { CapsuleWrapKind } from '@/lib/capsules';
import type { Curve } from '../motion';

/**
 * Les temps de l'ouverture d'une capsule (k04, k05, k07 du design 2.5,
 * chantier 44) : l'appui, l'ouverture propre à chaque emballage, puis ce qui
 * est commun aux trois. Sans React : les tests le lisent sous `node:test`.
 */

export const OPENING_MS = {
  /** L'emballage arrive ; un fondu immobile sans animation. */
  enter: 480,
  enterReduced: 120,
  /** L'appui maintenu, linéaire, et ses tics. */
  hold: 600,
  holdTicks: [200, 400, 600],
  /** Lâcher avant la fin : l'anneau se vide. */
  release: 200,
  /** En deçà, un toucher bref : l'emballage gigote, la phrase clignote. */
  brief: 200,
  /** Gigoter, 2 × 80 ms. */
  wiggle: 80,
  /** Le dos qui monte, puis sa pause. */
  back: 320,
  pause: 500,
  /** Le retournement. */
  flip: 320,
  /** Le texte de la révélation, et le fondu sans animation. */
  reveal: 200,
  fadeReduced: 200,
} as const;

/** Un temps de l'ouverture : où va l'emballage (de 0, fermé, à 2, ouvert), en combien, et son retour tactile. */
export type OpeningStep = {
  to: number;
  duration: number;
  curve: Curve;
  haptic: 'tick' | 'impact' | null;
};

/**
 * Ce qui est propre à chaque emballage (LISEZMOI, « L'ouverture ») : le
 * premier temps se joue pendant que la base tire la vignette, les suivants
 * une fois qu'elle l'a donnée.
 *
 * - La capsule se dévisse (280 ms), puis le dessus saute (240 ms, impact).
 * - Le nœud du furoshiki se défait (280 ms), puis les pans tombent à plat
 *   (320 ms, impact).
 * - L'onigiri, 1-2-3 : la languette fend le film, puis chaque moitié part,
 *   160 ms chacun, un tic chacun, l'impact au dernier.
 */
export const OPENING_STEPS: Readonly<
  Record<CapsuleWrapKind, { first: OpeningStep; rest: readonly OpeningStep[] }>
> = {
  capsule: {
    first: { to: 1, duration: 280, curve: 'standard', haptic: null },
    rest: [{ to: 2, duration: 240, curve: 'exit', haptic: 'impact' }],
  },
  furoshiki: {
    first: { to: 1, duration: 280, curve: 'standard', haptic: null },
    rest: [{ to: 2, duration: 320, curve: 'pop', haptic: 'impact' }],
  },
  onigiri: {
    first: { to: 1, duration: 160, curve: 'standard', haptic: 'tick' },
    rest: [
      { to: 1.5, duration: 160, curve: 'pop', haptic: 'tick' },
      { to: 2, duration: 160, curve: 'pop', haptic: 'impact' },
    ],
  },
};

/** Les tics qui restent à jouer, en ms depuis maintenant, quand l'appui reprend à `progress`. */
export function holdTicksFrom(progress: number): number[] {
  const done = Math.max(0, Math.min(1, progress)) * OPENING_MS.hold;
  return OPENING_MS.holdTicks
    .filter((at) => at > done && at < OPENING_MS.hold)
    .map((at) => at - done);
}

/** Ce que dure la sortie de la vignette : les temps d'après le tirage. */
export function riseDuration(wrap: CapsuleWrapKind): number {
  return OPENING_STEPS[wrap].rest.reduce((sum, step) => sum + step.duration, 0);
}
