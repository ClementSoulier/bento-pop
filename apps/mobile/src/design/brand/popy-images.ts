import content from '@bento-pop/brand/assets/mascot/popy-content.png';
import diable from '@bento-pop/brand/assets/mascot/popy-diable.png';
import enerve from '@bento-pop/brand/assets/mascot/popy-enerve.png';
import fille from '@bento-pop/brand/assets/mascot/popy-fille.png';
import gene from '@bento-pop/brand/assets/mascot/popy-gene.png';
import intelloEnerve from '@bento-pop/brand/assets/mascot/popy-intello-enerve.png';
import intello from '@bento-pop/brand/assets/mascot/popy-intello.png';
import malade from '@bento-pop/brand/assets/mascot/popy-malade.png';
import nani from '@bento-pop/brand/assets/mascot/popy-nani.png';
import contentGris from '@bento-pop/brand/assets/mascot/gris/popy-content.png';
import diableGris from '@bento-pop/brand/assets/mascot/gris/popy-diable.png';
import enerveGris from '@bento-pop/brand/assets/mascot/gris/popy-enerve.png';
import filleGris from '@bento-pop/brand/assets/mascot/gris/popy-fille.png';
import geneGris from '@bento-pop/brand/assets/mascot/gris/popy-gene.png';
import intelloEnerveGris from '@bento-pop/brand/assets/mascot/gris/popy-intello-enerve.png';
import intelloGris from '@bento-pop/brand/assets/mascot/gris/popy-intello.png';
import maladeGris from '@bento-pop/brand/assets/mascot/gris/popy-malade.png';
import naniGris from '@bento-pop/brand/assets/mascot/gris/popy-nani.png';
import { POPY_CROPS, type PopyCrop, type PopyFile } from './popy-crops';

/**
 * Les humeurs de Popy (chantier 30), sous les noms du design et de ses
 * fichiers : `bisou` est le fichier `fille`, `surpris` le fichier `nani`. Les
 * images sont celles de `packages/brand`, dont l'original de `popy-diable`
 * (D15), et non les copies du dossier de la refonte.
 */
export type Mood =
  | 'content'
  | 'bisou'
  | 'fille'
  | 'intello'
  | 'gene'
  | 'surpris'
  | 'nani'
  | 'enerve'
  | 'intello-enerve'
  | 'malade'
  | 'diable';

const FILES: Record<Mood, PopyFile> = {
  content: 'content',
  bisou: 'fille',
  fille: 'fille',
  intello: 'intello',
  gene: 'gene',
  surpris: 'nani',
  nani: 'nani',
  enerve: 'enerve',
  'intello-enerve': 'intello-enerve',
  malade: 'malade',
  diable: 'diable',
};

const SOURCES: Record<PopyFile, number> = {
  content,
  diable,
  enerve,
  fille,
  gene,
  'intello-enerve': intelloEnerve,
  intello,
  malade,
  nani,
};

/**
 * Les mêmes, grisées (chantier 42) : la Popy d'une médaille à débloquer.
 * Le design la grise par un filtre que React Native ne rend pas sur iOS sans
 * un drapeau natif ; `scripts/popy-gris.mjs` les tire des originaux, aux
 * mêmes dimensions, donc aux mêmes découpes.
 */
const GRAY_SOURCES: Record<PopyFile, number> = {
  content: contentGris,
  diable: diableGris,
  enerve: enerveGris,
  fille: filleGris,
  gene: geneGris,
  'intello-enerve': intelloEnerveGris,
  intello: intelloGris,
  malade: maladeGris,
  nani: naniGris,
};

export function popyImage(mood: Mood, gray = false): number {
  return (gray ? GRAY_SOURCES : SOURCES)[FILES[mood]];
}

/** Le carré du dessin dans l'original, cf. `popy-crops.ts`. */
export function popyCrop(mood: Mood): PopyCrop {
  return POPY_CROPS[FILES[mood]];
}
