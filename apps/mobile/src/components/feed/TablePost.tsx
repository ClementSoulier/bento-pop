import { memo } from 'react';
import { useGuestMarks } from '@/components/guest/use-guest-badges';
import { router } from 'expo-router';
import { popyKeyFor } from '@bento-pop/supabase-mobile/bento';
import { useBentoActions } from '@/components/social/use-bento-actions';
import { Post, popyTint } from '@/design';
import { bentoRoute } from '@/lib/bento-address';
import { sharedSlots } from '@/lib/compose-slots';
import { feedAccessibilityLabel, type FeedBento } from '@/lib/feed';
import { relativeDate } from '@/lib/relative-date';
import { stickerFor } from './sticker';

type TablePostProps = {
  bento: FeedBento;
  /** La largeur du plateau, cf. `tablePlateWidth`. */
  width: number;
  /** Horloge injectable, pour des captures et des tests reproductibles. */
  now?: number;
};

/**
 * Un bento au dessin du design (chantier 33) : le `Post`, son auteur et son Popy
 * (D18), le plateau en `feed`, la barre d'actions, et l'étiquette d'aujourd'hui
 * dans le `Sticker` du design (D21). La logique est celle du post d'avant (D5) : le
 * même libellé lu, la même page ouverte, le même cœur et la même bulle
 * (`useBentoActions`).
 */
export const TablePost = memo(function TablePost({ bento, width, now }: TablePostProps) {
  const { heart, bubble, onLike, onComment } = useBentoActions(bento.bentoId, bento.userId);
  const popy = popyKeyFor(bento.pseudo, bento.avatar);
  const guest = useGuestMarks()({ id: bento.userId, pseudo: bento.pseudo });
  return (
    <Post
      handle={`@${bento.pseudo}`}
      guest={guest}
      name={bento.displayName}
      time={relativeDate(bento.publishedAt, now)}
      mood={popy}
      color={popyTint(popy)}
      slots={sharedSlots(bento.cases, bento.slots)}
      width={width}
      sticker={stickerFor(bento)}
      accessibilityLabel={feedAccessibilityLabel(bento, now, guest !== null)}
      onPress={() => router.push(bentoRoute(bento.pseudo, bento.slug, bento.isPrimary))}
      heart={heart}
      bubble={bubble}
      onLike={onLike}
      onComment={onComment}
    />
  );
});
