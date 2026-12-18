import type { QuizWorkCardItem } from '@/design';
import { QUIZ_SHELVES } from '@/lib/quiz';
import { workProgress, type QuizWork } from '@/lib/quiz-works';
import type { CategoryKey } from '@/supabase/types';

/** Ce qu'une œuvre prend de son rayon : sa puce, la couleur d'une case, son filtre. */
type WorkShelf = { kind: string; filter: string; category: CategoryKey | null };

/**
 * Les couleurs d'une case sont celles des rayons : la même teinte, sous le nom qu'elle a
 * dans un bento. Les jeux vidéo n'ont pas de case à eux, et gardent le jaune.
 */
const WORK_SHELVES: Readonly<Record<string, WorkShelf>> = {
  jeux_video: { kind: 'Jeu', filter: 'Jeux', category: null },
  cinema: { kind: 'Film', filter: 'Films', category: 'film' },
  series_tele: { kind: 'Série', filter: 'Séries', category: 'series' },
  manga_anime: { kind: 'Manga', filter: 'Mangas', category: 'artist' },
  musique: { kind: 'Musique', filter: 'Musique', category: 'track' },
  livres_bd: { kind: 'Livre', filter: 'Livres', category: 'place' },
  internet: { kind: 'Créa', filter: 'Créateurs', category: 'creator' },
};

export function workShelf(key: string | null): WorkShelf {
  return WORK_SHELVES[key ?? ''] ?? { kind: 'Quiz', filter: 'Autres', category: null };
}

/** Les filtres de « Toutes les œuvres », dans l'ordre des rayons. */
export const WORK_FILTERS = QUIZ_SHELVES.map(({ key }) => ({ key, label: workShelf(key).filter }));

/** Les œuvres de la base, en cartes du design. */
export function workCards(works: readonly QuizWork[]): QuizWorkCardItem[] {
  return works.map((work) => {
    const { kind, category } = workShelf(work.shelf);
    return {
      id: work.id,
      name: work.name,
      image: work.image,
      category,
      kind,
      progress: workProgress(work),
      done: work.done,
      steps: work.steps,
    };
  });
}
