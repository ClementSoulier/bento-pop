/**
 * Les Popys et les teintes, pour les médailles des succès (42) et les
 * vignettes de la collection (43) : l'image de chaque Popy, et leurs noms du
 * design.
 */
import type { StaticImageData } from 'next/image';
import popyContent from '@bento-pop/brand/assets/mascot/popy-content.png';
import popyDiable from '@bento-pop/brand/assets/mascot/popy-diable.png';
import popyEnerve from '@bento-pop/brand/assets/mascot/popy-enerve.png';
import popyFille from '@bento-pop/brand/assets/mascot/popy-fille.png';
import popyGene from '@bento-pop/brand/assets/mascot/popy-gene.png';
import popyIntelloEnerve from '@bento-pop/brand/assets/mascot/popy-intello-enerve.png';
import popyIntello from '@bento-pop/brand/assets/mascot/popy-intello.png';
import popyMalade from '@bento-pop/brand/assets/mascot/popy-malade.png';
import popyNani from '@bento-pop/brand/assets/mascot/popy-nani.png';
import type { AchievementPopy, AchievementTint } from '@bento-pop/supabase-mobile/types';

export const POPY_IMAGES: Record<AchievementPopy, StaticImageData> = {
  content: popyContent,
  intello: popyIntello,
  fille: popyFille,
  gene: popyGene,
  nani: popyNani,
  diable: popyDiable,
  enerve: popyEnerve,
  'intello-enerve': popyIntelloEnerve,
  malade: popyMalade,
};

/** Les noms du design : « bisou » est le fichier `fille`, « surpris » le fichier `nani`. */
export const POPY_LABELS: Record<AchievementPopy, string> = {
  content: 'Content',
  intello: 'Intello',
  fille: 'Bisou',
  gene: 'Gêné',
  nani: 'Surpris',
  diable: 'Diable',
  enerve: 'Énervé',
  'intello-enerve': 'Intello énervé',
  malade: 'Malade',
};

export const TINT_LABELS: Record<AchievementTint, string> = {
  yolk: 'Jaune d’œuf',
  ume: 'Ume',
  thon: 'Thon',
  sakura: 'Sakura',
  shiso: 'Shiso',
  ramune: 'Ramune',
  wasabi: 'Wasabi',
};

/** L'adresse de l'image d'une Popy, pour le dessin d'une vignette. */
export function popySrc(mood: string): string {
  return (POPY_IMAGES[mood as AchievementPopy] ?? POPY_IMAGES.content).src;
}
