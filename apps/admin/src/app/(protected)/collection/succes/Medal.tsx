import Image from 'next/image';
import { ACHIEVEMENT_TINT_HEX } from '@bento-pop/supabase-mobile/bento';
import type { AchievementPopy, AchievementTint } from '@bento-pop/supabase-mobile/types';
import { POPY_IMAGES } from '@/components/popy';

export { POPY_IMAGES, POPY_LABELS, TINT_LABELS } from '@/components/popy';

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
