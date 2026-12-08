import Image, { type StaticImageData } from 'next/image';
import popyContent from '@bento-pop/brand/assets/mascot/popy-content.png';
import popyDiable from '@bento-pop/brand/assets/mascot/popy-diable.png';
import popyEnerve from '@bento-pop/brand/assets/mascot/popy-enerve.png';
import popyFille from '@bento-pop/brand/assets/mascot/popy-fille.png';
import popyGene from '@bento-pop/brand/assets/mascot/popy-gene.png';
import popyIntelloEnerve from '@bento-pop/brand/assets/mascot/popy-intello-enerve.png';
import popyIntello from '@bento-pop/brand/assets/mascot/popy-intello.png';
import popyMalade from '@bento-pop/brand/assets/mascot/popy-malade.png';
import popyNani from '@bento-pop/brand/assets/mascot/popy-nani.png';
import { ACHIEVEMENT_TINT_HEX } from '@bento-pop/supabase-mobile/bento';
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

/**
 * La médaille telle que l'app la dessine (`MedalDisc`) : la Popy sur sa
 * teinte, un contour noir, une ombre franche. `dimmed` : un succès à
 * débloquer, ou inactif.
 */
export function Medal({
  popy,
  tint,
  size = 40,
  dimmed = false,
}: {
  popy: AchievementPopy;
  tint: AchievementTint;
  size?: number;
  dimmed?: boolean;
}) {
  const image = POPY_IMAGES[popy];
  return (
    <span
      aria-hidden
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-bento-ink ${
        dimmed ? 'opacity-45 grayscale' : ''
      }`}
      style={{
        width: size,
        height: size,
        backgroundColor: ACHIEVEMENT_TINT_HEX[tint],
        boxShadow: `${Math.max(2, Math.round(size / 20))}px ${Math.max(2, Math.round(size / 20))}px 0 var(--bento-ink)`,
      }}
    >
      <Image
        src={image}
        alt=""
        width={Math.round(size * 0.82)}
        height={Math.round(size * 0.82)}
        style={{ marginTop: size * 0.08 }}
      />
    </span>
  );
}
