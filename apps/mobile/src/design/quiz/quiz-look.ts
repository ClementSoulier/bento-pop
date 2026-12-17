import type { QuizTint } from '@/lib/quiz';
import type { PaletteToken } from '../tokens';

/**
 * Les couleurs d'un thème de quiz (chantier 58, §4) : un rayon prend sa teinte du
 * garde-manger et son encre, un angle est noir et jaune. Pur, testé sous
 * `node:test`.
 */
export type QuizLook = {
  ground: PaletteToken;
  /** Les pois du fond, et leur force. */
  dots: PaletteToken;
  dotsOpacity: number;
  /** Le nom du thème. */
  ink: PaletteToken;
  /** Sous le nom : où l'on en est. */
  soft: PaletteToken;
  icon: PaletteToken;
  /** La barre d'avancée, et ce qu'il reste à remplir. */
  fill: PaletteToken;
  track: string;
  /** L'encre posée sur `fill` : « Nouvelle étape ». */
  onFill: PaletteToken;
  /** La tuile d'une étape finie. */
  tile: PaletteToken;
  /** Le thème de l'app à lire par-dessus : l'encre du retour, l'heure en haut. */
  scheme: 'light' | 'dark';
};

export function quizLook(tint: QuizTint | null, scheme: 'light' | 'dark'): QuizLook {
  if (tint) {
    return {
      ground: `${tint}-300`,
      dots: tint === 'yolk' ? 'yolk-600' : `${tint}-500`,
      dotsOpacity: 0.36,
      ink: 'nori-900',
      soft: 'neutral-850',
      icon: 'nori-900',
      fill: 'nori-900',
      track: 'rgba(14,14,14,0.16)',
      onFill: 'yolk-300',
      tile: `${tint}-300`,
      scheme: 'light',
    };
  }
  return {
    ground: scheme === 'dark' ? 'neutral-800' : 'nori-900',
    dots: 'yolk-300',
    dotsOpacity: 0.2,
    ink: 'neutral-0',
    soft: 'neutral-300',
    icon: 'yolk-300',
    // Une barre noire ne se verrait pas sur une carte noire.
    fill: 'yolk-300',
    track: 'rgba(255,255,255,0.2)',
    onFill: 'nori-900',
    // Les mets sont cernés de noir : sur une tuile noire, ils perdraient leur bord.
    tile: 'yolk-300',
    scheme: 'dark',
  };
}

/** La part d'une barre d'avancée, en pour cent. Une étape finie se voit toujours. */
export function quizShare(done: number, steps: number): number {
  if (steps <= 0 || done <= 0) return 0;
  return Math.min(100, Math.max(4, Math.round((done / steps) * 100)));
}
