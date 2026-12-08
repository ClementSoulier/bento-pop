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
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import type { AchievementPopy } from '@bento-pop/supabase-mobile/types';

/**
 * Correspondance clé Popy → asset web.
 *
 * La *sélection* vit dans `@bento-pop/supabase-mobile/bento`, partagée avec
 * l'app : un même compte doit afficher le même Popy des deux côtés, celui
 * qu'il a choisi ou celui de son pseudo (chantier 21, D7). Seul le
 * mapping vers le fichier est propre à chaque plateforme, l'app passant par
 * le bundler Metro et le web par `next/image`.
 *
 * Ce module est volontairement séparé des fonctions pures : il importe des
 * PNG, donc il n'est pas chargeable par le runner de tests.
 */
const POPY_IMAGES: Readonly<Record<AchievementPopy, StaticImageData>> = {
  content: popyContent,
  intello: popyIntello,
  fille: popyFille,
  gene: popyGene,
  nani: popyNani,
  diable: popyDiable,
  // Les trois de plus d'une médaille du chantier 42, jamais l'avatar d'un compte.
  enerve: popyEnerve,
  'intello-enerve': popyIntelloEnerve,
  malade: popyMalade,
};

/** Le Popy d'un compte : `users.avatar`, ou celui que tire son pseudo. */
export function popyFor(pseudo: string, avatar: string | null | undefined): StaticImageData {
  return POPY_IMAGES[popyKeyFor(pseudo, avatar)];
}

/** La Popy d'une médaille, parmi les neuf du chantier 42. */
export function popyImage(key: AchievementPopy): StaticImageData {
  return POPY_IMAGES[key];
}
